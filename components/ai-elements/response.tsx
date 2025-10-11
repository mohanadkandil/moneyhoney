import React, { memo } from 'react';
import { Text, View, StyleSheet } from 'react-native';

interface ResponseProps {
  children: string;
  className?: string;
}

export const Response = memo(({ children }: ResponseProps) => {
  // Simple markdown-like parsing for React Native
  const parseText = (text: string) => {
    const lines = text.split('\n');
    const elements: React.ReactNode[] = [];

    lines.forEach((line, index) => {
      // Handle headers (markdown-style)
      if (line.startsWith('# ')) {
        elements.push(
          <Text key={index} style={styles.h1}>
            {line.replace('# ', '')}
          </Text>
        );
      } else if (line.startsWith('## ')) {
        elements.push(
          <Text key={index} style={styles.h2}>
            {line.replace('## ', '')}
          </Text>
        );
      } else if (line.startsWith('### ')) {
        elements.push(
          <Text key={index} style={styles.h3}>
            {line.replace('### ', '')}
          </Text>
        );
      } else if (line.match(/^\d+\.\s/)) {
        // Handle numbered lists
        const content = line.replace(/^\d+\.\s/, '');
        elements.push(
          <Text key={index} style={styles.numberedPoint}>
            {line.match(/^\d+/)?.[0]}. {parseInlineFormatting(content)}
          </Text>
        );
      } else if (line.startsWith('- ') || line.startsWith('• ')) {
        // Handle bullet points
        const content = line.replace(/^[-•]\s*/, '');
        elements.push(
          <Text key={index} style={styles.bulletPoint}>
            • {parseInlineFormatting(content)}
          </Text>
        );
      } else if (line.startsWith('**') && line.endsWith('**')) {
        // Handle bold text
        elements.push(
          <Text key={index} style={styles.bold}>
            {line.replace(/^\*\*|\*\*$/g, '')}
          </Text>
        );
      } else if (line.trim() === '') {
        // Handle empty lines as spacing
        elements.push(<View key={index} style={styles.spacing} />);
      } else {
        // Regular text with inline formatting
        const formattedText = parseInlineFormatting(line);
        elements.push(
          <Text key={index} style={styles.paragraph}>
            {formattedText}
          </Text>
        );
      }
    });

    return elements;
  };

  const formatInlineText = (text: string) => {
    // Handle inline bold **text**
    if (text.includes('**')) {
      const parts = text.split('**');
      return parts.map((part, index) => {
        if (index % 2 === 1) {
          return (
            <Text key={index} style={styles.boldInline}>
              {part}
            </Text>
          );
        }
        return part;
      });
    }
    return text;
  };

  const parseInlineFormatting = (text: string): React.ReactNode[] => {
    // Handle inline bold **text**
    const parts = text.split(/(\*\*[^*]+\*\*)/);
    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <Text key={index} style={styles.boldInline}>
            {part.slice(2, -2)}
          </Text>
        );
      }
      return part;
    });
  };

  return <View style={styles.container}>{parseText(children)}</View>;
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  h1: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0F172A',
    marginVertical: 8,
  },
  h2: {
    fontSize: 18,
    fontWeight: '600',
    color: '#0F172A',
    marginVertical: 6,
  },
  h3: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
    marginVertical: 4,
  },
  paragraph: {
    fontSize: 16,
    lineHeight: 20,
    color: '#0F172A',
    marginVertical: 2,
  },
  bulletPoint: {
    fontSize: 16,
    lineHeight: 20,
    color: '#0F172A',
    marginVertical: 2,
    marginLeft: 8,
  },
  numberedPoint: {
    fontSize: 16,
    lineHeight: 20,
    color: '#0F172A',
    marginVertical: 2,
    marginLeft: 8,
  },
  bold: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0F172A',
    marginVertical: 2,
  },
  boldInline: {
    fontWeight: 'bold',
  },
  spacing: {
    height: 8,
  },
});

Response.displayName = 'Response';
